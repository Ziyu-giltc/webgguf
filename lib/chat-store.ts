import { sanitizeConversation, type ChatMessage, type Conversation } from '@/lib/chat'
import { CONVERSATION_STORE, openDb, toPromise } from '@/lib/db'

function isMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== 'object') return false
  const message = value as Partial<ChatMessage>
  return (
    typeof message.id === 'string' &&
    (message.role === 'user' || message.role === 'assistant') &&
    typeof message.content === 'string'
  )
}

function normalizeConversation(row: Conversation): Conversation | null {
  if (!row || typeof row.id !== 'string') return null
  const messages = Array.isArray(row.messages)
    ? row.messages.filter(isMessage)
    : []
  return {
    id: row.id,
    title: typeof row.title === 'string' && row.title ? row.title : '未命名对话',
    createdAt: row.createdAt ?? Date.now(),
    updatedAt: row.updatedAt ?? row.createdAt ?? Date.now(),
    modelName: typeof row.modelName === 'string' ? row.modelName : undefined,
    messages,
  }
}

export async function listConversations(): Promise<Conversation[]> {
  const db = await openDb()
  const rows = await toPromise<Conversation[]>(
    db
      .transaction(CONVERSATION_STORE)
      .objectStore(CONVERSATION_STORE)
      .getAll()
  )
  return rows
    .map(normalizeConversation)
    .filter((row): row is Conversation => row !== null)
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function saveConversation(
  conversation: Conversation
): Promise<void> {
  const db = await openDb()
  const clean = sanitizeConversation(conversation)
  await toPromise(
    db
      .transaction(CONVERSATION_STORE, 'readwrite')
      .objectStore(CONVERSATION_STORE)
      .put(clean)
  )
}

export async function deleteConversation(id: string): Promise<void> {
  const db = await openDb()
  await toPromise(
    db
      .transaction(CONVERSATION_STORE, 'readwrite')
      .objectStore(CONVERSATION_STORE)
      .delete(id)
  )
}

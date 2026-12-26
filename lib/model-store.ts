import { parseModelName } from '@/lib/format'
import {
  MODEL_FILE_STORE,
  MODEL_STORE,
  SETTINGS_STORE,
  openDb,
  toPromise,
} from '@/lib/db'

export type StoredModel = {
  id: string
  name: string
  fileName: string
  size: number
  addedAt: number
  quant: string | null
  params: string | null
}

export type ModelStatus = 'idle' | 'loading' | 'ready' | 'error'

const GGUF_MAGIC = [0x47, 0x47, 0x55, 0x46]

export async function checkGgufFile(file: File): Promise<string | null> {
  if (!/\.gguf$/i.test(file.name)) return `${file.name} 不是 .gguf 文件`
  if (file.size < 8) return `${file.name} 文件过小，不是有效的 GGUF 模型`
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer())
  if (!GGUF_MAGIC.every((byte, index) => head[index] === byte)) {
    return `${file.name} 的文件头不是 GGUF，可能已损坏`
  }
  return null
}

export async function listModels(): Promise<StoredModel[]> {
  const db = await openDb()
  const rows = await toPromise<StoredModel[]>(
    db.transaction(MODEL_STORE).objectStore(MODEL_STORE).getAll()
  )
  return rows.sort((a, b) => b.addedAt - a.addedAt)
}

export async function saveModel(file: File): Promise<StoredModel> {
  const parsed = parseModelName(file.name)
  const model: StoredModel = {
    id: crypto.randomUUID(),
    name: parsed.title,
    fileName: file.name,
    size: file.size,
    addedAt: Date.now(),
    quant: parsed.quant,
    params: parsed.params,
  }

  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([MODEL_STORE, MODEL_FILE_STORE], 'readwrite')
    tx.objectStore(MODEL_STORE).put(model)
    tx.objectStore(MODEL_FILE_STORE).put({ id: model.id, blob: file })
    tx.oncomplete = () => resolve()
    tx.onerror = () =>
      reject(tx.error ?? new Error('保存模型失败，浏览器存储空间可能不足'))
    tx.onabort = () =>
      reject(tx.error ?? new Error('保存模型被中断，浏览器存储空间可能不足'))
  })
  return model
}

export async function readModelBlob(id: string): Promise<Blob> {
  const db = await openDb()
  const row = await toPromise<{ id: string; blob: Blob } | undefined>(
    db.transaction(MODEL_FILE_STORE).objectStore(MODEL_FILE_STORE).get(id)
  )
  if (!row?.blob) {
    throw new Error('找不到模型文件，它可能已被浏览器清理，请重新导入')
  }
  return row.blob
}

export async function deleteModel(id: string): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([MODEL_STORE, MODEL_FILE_STORE], 'readwrite')
    tx.objectStore(MODEL_STORE).delete(id)
    tx.objectStore(MODEL_FILE_STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('删除模型失败'))
    tx.onabort = () => reject(tx.error ?? new Error('删除模型失败'))
  })
}

export async function getLastModelId(): Promise<string | null> {
  const db = await openDb()
  const row = await toPromise<{ key: string; value: string } | undefined>(
    db.transaction(SETTINGS_STORE).objectStore(SETTINGS_STORE).get('lastModelId')
  )
  return row?.value ?? null
}

export async function setLastModelId(id: string | null): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(SETTINGS_STORE, 'readwrite')
    if (id) tx.objectStore(SETTINGS_STORE).put({ key: 'lastModelId', value: id })
    else tx.objectStore(SETTINGS_STORE).delete('lastModelId')
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('写入设置失败'))
  })
}

export async function getStorageQuota(): Promise<number | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return null
  }
  try {
    const { quota = 0 } = await navigator.storage.estimate()
    return quota || null
  } catch {
    return null
  }
}

export async function requestPersistentStorage(): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return
  try {
    if (!(await navigator.storage.persisted())) {
      await navigator.storage.persist()
    }
  } catch {
    // Persistence is best-effort; the model is still stored either way.
  }
}

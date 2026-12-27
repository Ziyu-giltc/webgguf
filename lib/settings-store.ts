import { SETTINGS_STORE, openDb, toPromise } from '@/lib/db'

const RENDER_USER_MARKDOWN_KEY = 'renderUserMarkdown'

export async function getRenderUserMarkdown(): Promise<boolean> {
  const db = await openDb()
  const row = await toPromise<{ key: string; value: boolean } | undefined>(
    db
      .transaction(SETTINGS_STORE)
      .objectStore(SETTINGS_STORE)
      .get(RENDER_USER_MARKDOWN_KEY)
  )
  return row?.value === true
}

export async function setRenderUserMarkdown(enabled: boolean): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(SETTINGS_STORE, 'readwrite')
    tx.objectStore(SETTINGS_STORE).put({
      key: RENDER_USER_MARKDOWN_KEY,
      value: enabled,
    })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('写入设置失败'))
    tx.onabort = () => reject(tx.error ?? new Error('写入设置失败'))
  })
}

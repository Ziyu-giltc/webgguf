export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  )
  const value = bytes / 1024 ** exponent
  const digits = exponent === 0 || value >= 100 ? 0 : 1
  return `${value.toFixed(digits)} ${units[exponent]}`
}

export function formatSpeed(tokensPerSecond: number): string {
  if (!Number.isFinite(tokensPerSecond) || tokensPerSecond <= 0) return '—'
  return `${tokensPerSecond >= 100 ? tokensPerSecond.toFixed(0) : tokensPerSecond.toFixed(1)} tok/s`
}

export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  if (diff < minute) return '刚刚'
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`
  if (diff < 7 * day) return `${Math.floor(diff / day)} 天前`
  const date = new Date(timestamp)
  const now = new Date()
  const monthDay = `${date.getMonth() + 1}月${date.getDate()}日`
  return date.getFullYear() === now.getFullYear()
    ? monthDay
    : `${date.getFullYear()}年${monthDay}`
}

const QUANT_PATTERN =
  /(IQ[1-4]_(?:XXS|XS|S|M|L)|Q[2-8]_K_[SML]|Q[2-8]_K|TQ[12]_0|Q[2-8]_[01]|F16|F32|BF16|MXFP4)/i

const PARAMS_PATTERN = /(\d+(?:\.\d+)?)B(?![A-Za-z])/i

export type ParsedModelName = {
  title: string
  quant: string | null
  params: string | null
}

export function parseModelName(fileName: string): ParsedModelName {
  const title = fileName.replace(/\.gguf$/i, '')
  const quant = title.match(QUANT_PATTERN)?.[1]?.toUpperCase() ?? null
  const params = title.match(PARAMS_PATTERN)?.[1] ?? null
  return { title, quant, params: params ? `${params}B` : null }
}

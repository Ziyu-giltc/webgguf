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

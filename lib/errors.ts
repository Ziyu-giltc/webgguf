export function describeError(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '未知错误'
  const text = raw.toLowerCase()

  if (
    text.includes('out of memory') ||
    text.includes('bad_alloc') ||
    text.includes('failed to allocate') ||
    text.includes('memory')
  ) {
    return '内存不足：模型超出了当前标签页可用的内存，请换用更小的量化模型后重试。'
  }
  if (text.includes('quota') || text.includes('storage')) {
    return '浏览器存储空间不足，无法写入模型文件。请清理磁盘空间后重试。'
  }
  return raw
}

export function EngineLoader({
  name,
  stage,
}: {
  name?: string
  stage: string
}) {
  return (
    <div className="flex flex-1 items-center justify-center px-2">
      <div className="w-full max-w-sm" role="status" aria-live="polite">
        <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-primary">
          正在本地部署
        </p>
        <p className="mt-2 truncate font-mono text-[15px] font-medium text-foreground">
          {name ?? '模型'}
        </p>
        <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-secondary">
          <div className="animate-gguf-slide h-full w-1/3 rounded-full bg-primary" />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{stage || '准备中'}…</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          模型会读入当前标签页的内存，载入完成前请不要关闭页面。
        </p>
      </div>
    </div>
  )
}

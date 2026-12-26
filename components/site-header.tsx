export function SiteHeader() {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-background px-4 sm:px-6">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-7 items-center justify-center rounded-md bg-primary font-mono text-[13px] font-semibold text-primary-foreground"
        >
          w
        </span>
        <span className="font-mono text-[15px] font-semibold tracking-tight text-foreground">
          web<span className="text-primary">gguf</span>
        </span>
      </div>
      <p className="flex items-center gap-2 rounded-full border border-border px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
        llama.cpp · wasm · 本机
      </p>
    </header>
  )
}

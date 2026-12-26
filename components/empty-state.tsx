import { Play, Upload } from 'lucide-react'
import { formatBytes } from '@/lib/format'
import type { StoredModel } from '@/lib/model-store'

export function EmptyState({
  onPick,
  importing,
  resumeModel,
  onResume,
}: {
  onPick: () => void
  importing: string | null
  resumeModel: StoredModel | null
  onResume: () => void
}) {
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="w-full max-w-lg space-y-3">
        {resumeModel && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">上次使用</p>
              <p
                className="mt-0.5 truncate font-mono text-[13px] font-medium text-foreground"
                title={resumeModel.fileName}
              >
                {resumeModel.name}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                {formatBytes(resumeModel.size)}
                {resumeModel.quant ? ` · ${resumeModel.quant}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onResume}
              disabled={!!importing}
              aria-label={`载入上次使用的模型 ${resumeModel.name}`}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-strong disabled:opacity-60"
            >
              <Play className="size-3 fill-current" aria-hidden="true" />
              载入
            </button>
          </div>
        )}

        <div className="flex flex-col items-center rounded-xl border border-dashed border-primary/35 bg-muted px-6 py-10 text-center">
          <span
            aria-hidden="true"
            className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <Upload className="size-5" />
          </span>
          <p className="mt-4 text-base font-medium text-foreground">
            把 GGUF 模型拖到这里
          </p>
          <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
            模型保存在此浏览器中，推理也在本机完成。建议使用{' '}
            <span className="whitespace-nowrap">0.5B–4B</span> 参数的 Q4 量化版本。
          </p>
          <button
            type="button"
            onClick={onPick}
            disabled={!!importing}
            className="mt-5 inline-flex h-9 items-center rounded-lg border border-primary/40 bg-background px-4 text-sm font-medium text-primary transition-colors hover:bg-accent disabled:opacity-60"
          >
            选择文件
          </button>
          {importing && (
            <p className="mt-3 max-w-full truncate font-mono text-xs text-primary">
              正在保存 {importing}…
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
